class TextsController < ApplicationController
  def edit
    @text = Text.find(params[:id])
  end

  def update
    @text = Text.find(params[:id])
    @text.update!(params.require(:text).permit(:body))
    # The page's switches (symbol set, language) stay after saving.
    redirect_to edit_text_path(@text, request.query_parameters.slice("level", "lang")), notice: "Zapisano."
  end
end
